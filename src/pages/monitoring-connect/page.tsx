import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import {
  useLiveMonitoring,
  PROVIDER_META,
  type MonitoringProvider,
  type MonitoringConnection,
} from "@/hooks/useLiveMonitoring";
import {
  loadAllSystemsAsync,
  getActiveSystemId,
  type OffGridSystem,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import IntentBreadcrumb from "@/components/feature/IntentBreadcrumb";

// ─── Connection Form Modal ────────────────────────────────────────────────────

function ConnectionFormModal({
  provider,
  systemId,
  existing,
  onSave,
  onClose,
  onTest,
}: {
  provider: MonitoringProvider;
  systemId: string;
  existing: MonitoringConnection | null;
  onSave: (data: Partial<MonitoringConnection> & { provider: MonitoringProvider }) => Promise<boolean>;
  onClose: () => void;
  onTest: (connectionId: string) => Promise<{ success: boolean; error?: string; reading?: { soc_percent: number | null; pv_power_w: number | null } }>;
}) {
  const meta = PROVIDER_META[provider];
  const [fields, setFields] = useState<Record<string, string>>(
    Object.fromEntries(
      meta.fields.map((f) => [f.key, (existing as Record<string, unknown> | null)?.[f.key] as string ?? ""])
    )
  );
  const [displayName, setDisplayName] = useState(existing?.display_name ?? meta.label);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string; soc: number | null; pvPower: number | null } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(existing?.id ?? null);

  // Renogy device picker state
  const [fetchingDevices, setFetchingDevices] = useState(false);
  const [deviceList, setDeviceList] = useState<{ deviceId: string; sn: string; onlineStatus: number }[]>([]);
  const [deviceFetchError, setDeviceFetchError] = useState<string | null>(null);
  const [deviceFetchErrorType, setDeviceFetchErrorType] = useState<"auth" | "empty" | "network" | "timeout" | "unknown" | null>(null);
  const [deviceFetchDone, setDeviceFetchDone] = useState(false);
  const [hubModeExpanded, setHubModeExpanded] = useState(false);

  const isRenogy = provider === "renogy_one";

  // For allFilled: device_id is optional for renogy
  const requiredFields = isRenogy
    ? meta.fields.filter((f) => f.key !== "renogy_device_id")
    : meta.fields;
  const allFilled = requiredFields.every((f) => (fields[f.key] ?? "").trim().length > 0);

  const canFetchDevices =
    isRenogy &&
    (fields["renogy_access_key"] ?? "").trim().length > 0 &&
    (fields["renogy_secret_key"] ?? "").trim().length > 0;

  const handleFetchDevices = async () => {
    if (!canFetchDevices) return;
    setFetchingDevices(true);
    setDeviceFetchError(null);
    setDeviceFetchErrorType(null);
    setDeviceFetchDone(false);
    setDeviceList([]);

    // Timeout wrapper — Renogy API + edge function cold start can be slow
    // We give 25s total and show a "still working" message after 8s
    const timeoutMs = 25000;
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("__timeout__")), timeoutMs)
    );

    // Show "still working" hint after 8s
    const slowTimer = setTimeout(() => {
      if (fetchingDevices) {
        setDeviceFetchError("__slow__");
        setDeviceFetchErrorType(null);
      }
    }, 8000);

    try {
      const fetchPromise = supabase.functions.invoke("fetch-monitoring-data", {
        body: {
          action: "list_renogy_devices",
          renogy_access_key: fields["renogy_access_key"].trim(),
          renogy_secret_key: fields["renogy_secret_key"].trim(),
        },
      });

      const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);
      clearTimeout(slowTimer);

      if (error) {
        // Network / edge function error
        const msg = error.message ?? "";
        const isNetwork = msg.toLowerCase().includes("fetch") || msg.toLowerCase().includes("network") || msg.toLowerCase().includes("failed to send");
        setDeviceFetchErrorType(isNetwork ? "network" : "unknown");
        setDeviceFetchError(msg || "Could not reach the Renogy API");
      } else if (!data?.success) {
        // Use error_type from edge function if available, otherwise classify locally
        const raw = (data?.error ?? "") as string;
        const serverType = data?.error_type as string | undefined;
        if (serverType === "auth" || raw.toLowerCase().includes("401") || raw.toLowerCase().includes("unauthori") || raw.toLowerCase().includes("signature") || raw.toLowerCase().includes("access key")) {
          setDeviceFetchErrorType("auth");
          setDeviceFetchError(raw || "Authentication failed — check your Access Key and Secret Key");
        } else if (serverType === "timeout" || raw.toLowerCase().includes("timeout") || raw.toLowerCase().includes("took >")) {
          setDeviceFetchErrorType("timeout");
          setDeviceFetchError(raw || "Renogy API timed out");
        } else {
          setDeviceFetchErrorType("unknown");
          setDeviceFetchError(raw || "Renogy API returned an error");
        }
      } else {
        const devices = data.devices ?? [];
        setDeviceList(devices);
        setDeviceFetchDone(true);
        if (devices.length === 0) {
          // Auth succeeded but no devices — the email-mismatch silent failure
          setDeviceFetchErrorType("empty");
        } else if (!(fields["renogy_device_id"] ?? "").trim()) {
          // Auto-select first device
          setFields((prev) => ({ ...prev, renogy_device_id: devices[0].deviceId }));
        }
      }
    } catch (e) {
      clearTimeout(slowTimer);
      const msg = e instanceof Error ? e.message : "Unknown error";
      if (msg === "__timeout__") {
        setDeviceFetchErrorType("timeout");
        setDeviceFetchError("Request timed out after 25 seconds");
      } else {
        setDeviceFetchErrorType("network");
        setDeviceFetchError(msg);
      }
    } finally {
      setFetchingDevices(false);
    }
  };

  const [saveError, setSaveError] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    setDebugInfo(null);

    if (!systemId || systemId.trim() === "") {
      setSaveError("No system selected — go to My Systems, create or select a system, then return here.");
      setSaving(false);
      return;
    }

    const payload: Partial<MonitoringConnection> & { provider: MonitoringProvider } = {
      ...(existing?.id ? { id: existing.id } : {}),
      provider,
      display_name: displayName.trim() || meta.label,
      system_id: systemId,
      ...Object.fromEntries(meta.fields.map((f) => [f.key, fields[f.key]?.trim() ?? ""])),
    };

    try {
      const ok = await onSave(payload);
      setSaving(false);
      if (ok) {
        onClose();
      } else {
        setSaveError("Save failed — check your internet connection and try again.");
      }
    } catch (e) {
      setSaving(false);
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[MonitoringForm] save failed:", msg);
      setSaveError(msg);
    }
  };

  const handleTest = async () => {
    if (!savedId) {
      setSaving(true);
      const payload: Partial<MonitoringConnection> & { provider: MonitoringProvider } = {
        ...(existing?.id ? { id: existing.id } : {}),
        provider,
        display_name: displayName.trim() || meta.label,
        system_id: systemId,
        ...Object.fromEntries(meta.fields.map((f) => [f.key, fields[f.key]?.trim() ?? ""])),
      };
      const ok = await onSave(payload);
      setSaving(false);
      if (!ok) return;
      return;
    }
    setTesting(true);
    setTestResult(null);
    const result = await onTest(savedId);
    setTestResult({
      success: result.success,
      error: result.error,
      soc: result.reading?.soc_percent,
      pvPower: result.reading?.pv_power_w,
    });
    setTesting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, #000 55%, transparent)", backdropFilter: "blur(6px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-3xl overflow-hidden"
        style={{ background: "#ffffff", maxHeight: "90vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-5 border-b" style={{ borderColor: "#f0ece4" }}>
          <div
            className="w-10 h-10 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `${meta.color}15` }}
          >
            <i className={`${meta.icon} text-xl`} style={{ color: meta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
              {existing ? `Edit ${meta.label}` : `Connect ${meta.label}`}
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{meta.description}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "#f5f2ec" }}
          >
            <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {/* Renogy email-match warning banner */}
          {isRenogy && (
            <div
              className="flex items-start gap-3 p-4 rounded-xl"
              style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.30)" }}
            >
              <i className="ri-alert-line text-base flex-shrink-0 mt-0.5" style={{ color: "#f59e0b" }} />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-black mb-0.5" style={{ color: "#92400e" }}>Important: email addresses must match</p>
                <p className="text-[11px] leading-relaxed" style={{ color: "#78350f" }}>
                  Your Renogy developer account email at{" "}
                  <a href="https://platform.renogy.com" target="_blank" rel="nofollow noopener noreferrer" className="font-bold underline" style={{ color: "#b45309" }}>platform.renogy.com</a>{" "}
                  <strong>must match</strong> the email your hub is paired to in the DC Home App. If they differ, the API will authenticate but return an empty device list — with no error message.
                </p>
              </div>
            </div>
          )}

          {/* API is read-only note */}
          {isRenogy && (
            <div
              className="flex items-center gap-2.5 p-3 rounded-xl"
              style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.18)" }}
            >
              <i className="ri-eye-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
              <p className="text-[11px]" style={{ color: "#166534" }}>
                <strong>Read-only access</strong> — this integration only reads data from your device. It cannot send commands or change any settings.
              </p>
            </div>
          )}

          {/* Setup link */}
          <div className="flex items-center gap-2.5 p-3 rounded-xl" style={{ background: "#faf8f4", border: "1px solid #e8e3da" }}>
            <i className="ri-external-link-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              Don&apos;t have API keys yet?{" "}
              <a
                href={meta.setupUrl}
                target="_blank"
                rel="nofollow noopener noreferrer"
                className="font-bold underline cursor-pointer"
                style={{ color: meta.color }}
              >
                Get your {meta.label} API keys →
              </a>
            </p>
          </div>

          {/* Display name */}
          <div>
            <label className="block text-[11px] font-bold mb-1.5" style={{ color: "var(--color-ink)" }}>
              Connection name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm border outline-none transition-all"
              style={{ borderColor: "#e8e3da", background: "#faf8f4" }}
              placeholder={`e.g. My ${meta.label} System`}
            />
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              How it appears in your dashboard
            </p>
          </div>

          {/* API fields */}
          {meta.fields.map((field) => {
            const isDeviceIdField = isRenogy && field.key === "renogy_device_id";
            return (
              <div key={field.key}>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                    {field.label}
                  </label>
                  {/* Fetch devices button inline with Device ID label */}
                  {isDeviceIdField && (
                    <button
                      onClick={handleFetchDevices}
                      disabled={!canFetchDevices || fetchingDevices}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                      style={{
                        background: canFetchDevices ? `${meta.color}12` : "#f5f2ec",
                        color: canFetchDevices ? meta.color : "#a0b0a4",
                        border: `1px solid ${canFetchDevices ? `${meta.color}25` : "#e0dbd0"}`,
                        opacity: !canFetchDevices ? 0.6 : 1,
                      }}
                    >
                      <i className={`ri-loader-4-line text-[10px] ${fetchingDevices ? "animate-spin" : "hidden"}`} />
                      <i className={`ri-search-line text-[10px] ${fetchingDevices ? "hidden" : ""}`} />
                      {fetchingDevices
                        ? (deviceFetchError === "__slow__" ? "Still working..." : "Searching...")
                        : "Find my devices"}
                    </button>
                  )}
                </div>

                {/* Device picker dropdown if we have a list */}
                {isDeviceIdField && deviceList.length > 0 ? (
                  <div>
                    <select
                      value={fields[field.key] ?? ""}
                      onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl text-sm border outline-none transition-all cursor-pointer"
                      style={{ borderColor: "#e8e3da", background: "#faf8f4", color: "#1c2b1e" }}
                    >
                      <option value="">Auto-detect (first device)</option>
                      {deviceList.map((d) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.sn || d.name || d.deviceId} {d.onlineStatus === "online" ? "● Online" : "○ Offline"}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] mt-1" style={{ color: "var(--color-success)" }}>
                      <i className="ri-check-line mr-0.5" />
                      {deviceList.length} device{deviceList.length > 1 ? "s" : ""} found on your account
                    </p>
                  </div>
                ) : (
                  <input
                    type={field.type}
                    value={fields[field.key] ?? ""}
                    onChange={(e) => setFields((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl text-sm border outline-none transition-all font-mono"
                    style={{ borderColor: "#e8e3da", background: "#faf8f4" }}
                    placeholder={field.placeholder}
                    autoComplete="off"
                  />
                )}

                {/* Slow fetch hint — shows after 8s while still loading */}
                {isDeviceIdField && fetchingDevices && deviceFetchError === "__slow__" && (
                  <div className="mt-2 flex items-center gap-2 p-2.5 rounded-xl" style={{ background: `${meta.color}08`, border: `1px solid ${meta.color}20` }}>
                    <i className="ri-time-line text-sm flex-shrink-0" style={{ color: meta.color }} />
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      Still connecting — the Renogy API can take up to 25 seconds on first call. Hang tight…
                    </p>
                  </div>
                )}

                {/* Device fetch error — classified */}
                {isDeviceIdField && deviceFetchError && deviceFetchError !== "__slow__" && deviceFetchErrorType !== "empty" && (
                  <div
                    className="mt-2 p-3 rounded-xl flex flex-col gap-2"
                    style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.20)" }}
                  >
                    <div className="flex items-start gap-2">
                      <i
                        className={`${
                          deviceFetchErrorType === "timeout" ? "ri-time-line" :
                          deviceFetchErrorType === "network" ? "ri-wifi-off-line" :
                          "ri-error-warning-line"
                        } text-sm flex-shrink-0 mt-0.5`}
                        style={{ color: "#f43f5e" }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold" style={{ color: "#f43f5e" }}>
                          {deviceFetchErrorType === "auth" && "Authentication failed"}
                          {deviceFetchErrorType === "timeout" && "Request timed out"}
                          {deviceFetchErrorType === "network" && "Network error"}
                          {deviceFetchErrorType === "unknown" && "Search failed"}
                        </p>
                        <p className="text-[10px] mt-0.5 break-words" style={{ color: "var(--color-ink-muted)" }}>
                          {deviceFetchErrorType === "auth" &&
                            "Your Access Key or Secret Key is incorrect. Double-check both — the Secret Key is only shown once at creation. If lost, generate a new one at platform.renogy.com."}
                          {deviceFetchErrorType === "timeout" &&
                            "The Renogy API took too long to respond. Check your hub is online in the DC Home App, then try again."}
                          {deviceFetchErrorType === "network" &&
                            "Couldn\u2019t reach the Renogy API. Check your internet connection and try again."}
                          {deviceFetchErrorType === "unknown" &&
                            (deviceFetchError ?? "An unexpected error occurred. Try again or enter your Device ID manually.")}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleFetchDevices}
                      disabled={fetchingDevices}
                      className="self-start flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                      style={{ background: "rgba(244,63,94,0.10)", color: "#f43f5e", border: "1px solid rgba(244,63,94,0.20)" }}
                    >
                      <i className="ri-refresh-line text-[10px]" />
                      Try again
                    </button>
                  </div>
                )}

                {/* Empty result — auth worked but no devices (email mismatch) */}
                {isDeviceIdField && deviceFetchDone && deviceFetchErrorType === "empty" && (
                  <div
                    className="mt-2 p-3 rounded-xl"
                    style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.25)" }}
                  >
                    <div className="flex items-start gap-2 mb-2">
                      <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f59e0b" }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold" style={{ color: "#92400e" }}>API connected — but no devices found</p>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "#78350f" }}>
                          Your keys are valid, but no devices are linked to this account. The most common cause:
                        </p>
                      </div>
                    </div>
                    <ul className="text-[10px] space-y-1 ml-6" style={{ color: "#78350f" }}>
                      <li className="flex items-start gap-1.5">
                        <i className="ri-arrow-right-s-line text-[10px] flex-shrink-0 mt-0.5" />
                        The email on your{" "}
                        <a href="https://platform.renogy.com" target="_blank" rel="nofollow noopener noreferrer" className="font-bold underline" style={{ color: "#b45309" }}>platform.renogy.com</a>{" "}
                        account doesn&apos;t match the email your hub is paired to in the DC Home App
                      </li>
                      <li className="flex items-start gap-1.5">
                        <i className="ri-arrow-right-s-line text-[10px] flex-shrink-0 mt-0.5" />
                        Your hub hasn&apos;t synced recently — open the DC Home App and check it&apos;s online
                      </li>
                    </ul>
                    <button
                      onClick={handleFetchDevices}
                      disabled={fetchingDevices}
                      className="mt-2 ml-6 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                      style={{ background: "rgba(245,158,11,0.12)", color: "#b45309", border: "1px solid rgba(245,158,11,0.25)" }}
                    >
                      <i className="ri-refresh-line text-[10px]" />
                      Search again
                    </button>
                  </div>
                )}

                {!isDeviceIdField && (
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-information-line mr-0.5" />
                    {field.hint}
                  </p>
                )}

                {isDeviceIdField && !deviceFetchError && !deviceFetchDone && deviceList.length === 0 && (
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                    <i className="ri-information-line mr-0.5" />
                    {field.hint}
                  </p>
                )}

                {/* Hub Mode collapsible hint */}
                {isDeviceIdField && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setHubModeExpanded((v) => !v)}
                      className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ color: meta.color }}
                    >
                      <i className={`${hubModeExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-[10px]`} />
                      Hub Mode? Find your Device ID
                    </button>
                    {hubModeExpanded && (
                      <div
                        className="mt-2 p-3 rounded-xl"
                        style={{ background: `${meta.color}08`, border: `1px solid ${meta.color}20` }}
                      >
                        <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink)" }}>
                          In Hub Mode, each sub-device has its own ID:
                        </p>
                        <table className="w-full text-[10px]" style={{ borderCollapse: "collapse" }}>
                          <thead>
                            <tr style={{ borderBottom: `1px solid ${meta.color}20` }}>
                              <th className="text-left pb-1 font-bold" style={{ color: "var(--color-ink-muted)" }}>Device type</th>
                              <th className="text-left pb-1 font-bold" style={{ color: "var(--color-ink-muted)" }}>Device ID</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              { type: "MPPT Controller", ids: "96 or 97" },
                              { type: "Battery Monitor", ids: "48, 49, or 50" },
                              { type: "Inverter", ids: "32" },
                              { type: "Standalone device", ids: "255" },
                            ].map((row) => (
                              <tr key={row.type} style={{ borderBottom: `1px solid ${meta.color}10` }}>
                                <td className="py-1 pr-3" style={{ color: "var(--color-ink)" }}>{row.type}</td>
                                <td className="py-1 font-mono font-bold" style={{ color: meta.color }}>{row.ids}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <p className="text-[10px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
                          Use &ldquo;Find my devices&rdquo; above to auto-detect — or enter the ID manually if you know it.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Test result */}
          {testResult && (
            <div
              className="flex items-start gap-3 p-4 rounded-xl"
              style={{
                background: testResult.success ? "rgba(34,197,94,0.06)" : "rgba(244,63,94,0.06)",
                border: `1px solid ${testResult.success ? "rgba(34,197,94,0.20)" : "rgba(244,63,94,0.20)"}`,
              }}
            >
              <i
                className={`${testResult.success ? "ri-checkbox-circle-line" : "ri-error-warning-line"} text-base flex-shrink-0 mt-0.5`}
                style={{ color: testResult.success ? "var(--color-success)" : "#f43f5e" }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: testResult.success ? "var(--color-success)" : "#f43f5e" }}>
                  {testResult.success ? "Connection successful!" : "Connection failed"}
                </p>
                {testResult.success && (
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {testResult.soc !== null && testResult.soc !== undefined ? `Battery: ${testResult.soc}% SOC` : ""}
                    {testResult.pvPower !== null && testResult.pvPower !== undefined ? ` · PV: ${testResult.pvPower}W` : ""}
                    {!testResult.soc && !testResult.pvPower ? "Live data is flowing." : ""}
                  </p>
                )}
                {testResult.error && (
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{testResult.error}</p>
                )}
              </div>
            </div>
          )}

          {/* Save error with suggested fixes */}
          {(saveError || debugInfo) && (
            <div className="flex items-start gap-3 p-4 rounded-xl" style={{
              background: saveError ? "rgba(244,63,94,0.06)" : "#faf8f4",
              border: `1px solid ${saveError ? "rgba(244,63,94,0.20)" : "#e0dbd0"}`,
            }}>
              <i className={`${saveError ? "ri-error-warning-line" : "ri-information-line"} text-base flex-shrink-0 mt-0.5`}
                style={{ color: saveError ? "#f43f5e" : "#a0b0a4" }} />
              <div className="flex-1 min-w-0">
                {saveError && (
                  <p className="text-sm font-bold mb-1" style={{ color: "#f43f5e" }}>Save failed</p>
                )}
                {saveError && (
                  <p className="text-[11px] break-words mb-2" style={{ color: "var(--color-ink-muted)" }}>{saveError}</p>
                )}
                {saveError && isRenogy && (
                  <div className="flex flex-col gap-1">
                    <p className="text-[10px] font-bold" style={{ color: "#f43f5e" }}>Things to check:</p>
                    <ul className="text-[10px] space-y-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />Access Key starts with <span className="font-mono font-bold">ak...</span> and Secret Key starts with <span className="font-mono font-bold">sk...</span></li>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />Secret Key is only shown once at creation — if lost, generate a new one at platform.renogy.com</li>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />Developer account email matches the DC Home App email your hub is paired to</li>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />Hub is online and has synced recently in the DC Home App</li>
                    </ul>
                  </div>
                )}
                {saveError && !isRenogy && (
                  <div className="flex flex-col gap-1">
                    <p className="text-[10px] font-bold" style={{ color: "#f43f5e" }}>Things to check:</p>
                    <ul className="text-[10px] space-y-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />All required fields are filled in correctly</li>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />You&apos;re connected to the internet</li>
                      <li className="flex items-start gap-1.5"><i className="ri-checkbox-blank-circle-line text-[8px] mt-0.5 flex-shrink-0" />Your API credentials haven&apos;t expired or been revoked</li>
                    </ul>
                  </div>
                )}
                {debugInfo && (
                  <p className="text-[10px] mt-1.5 font-mono break-all" style={{ color: "var(--color-ink-faint)" }}>{debugInfo}</p>
                )}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            {savedId && (
              <button
                onClick={handleTest}
                disabled={testing || !allFilled}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: `${meta.color}12`,
                  color: meta.color,
                  border: `1px solid ${meta.color}25`,
                  opacity: testing || !allFilled ? 0.6 : 1,
                }}
              >
                {testing ? (
                  <><i className="ri-loader-4-line animate-spin text-sm" />Testing...</>
                ) : (
                  <><i className="ri-signal-wifi-line text-sm" />Test</>
                )}
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "#f5f2ec", color: "#6b7c6e" }}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !allFilled}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all text-white"
              style={{ background: meta.color, opacity: saving || !allFilled ? 0.6 : 1 }}
            >
              {saving ? (
                <><i className="ri-loader-4-line animate-spin text-sm" />Saving...</>
              ) : (
                <><i className="ri-save-line text-sm" />{existing ? "Update" : "Save Connection"}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Live Reading Preview ─────────────────────────────────────────────────────

function LiveReadingPreview({ connection, onRefresh, isFetching }: {
  connection: MonitoringConnection;
  onRefresh: () => void;
  isFetching: boolean;
}) {
  const { latestReading } = useLiveMonitoring(connection.system_id);
  const meta = PROVIDER_META[connection.provider];

  if (!latestReading) return null;

  const lastSyncLabel = (() => {
    if (!connection.last_sync_at) return "Never synced";
    const mins = Math.floor((Date.now() - new Date(connection.last_sync_at).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  })();

  const chargeStateLabels: Record<string, string> = {
    bulk: "Bulk charging",
    absorption: "Absorption",
    float: "Float (full)",
    equalize: "Equalizing",
    off: "Off",
    "0": "Off",
    "1": "Bulk charging",
    "2": "Absorption",
    "3": "Float (full)",
    "4": "Equalizing",
  };

  return (
    <div className="mt-3 p-4 rounded-2xl" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full animate-pulse flex-shrink-0"
            style={{ background: latestReading.is_live ? "var(--color-success)" : "var(--color-warning)" }}
          />
          <span className="text-[10px] font-bold" style={{ color: latestReading.is_live ? "var(--color-success)" : "var(--color-warning)" }}>
            {latestReading.is_live ? "Live" : "Stale"} · {lastSyncLabel}
          </span>
        </div>
        <button
          onClick={onRefresh}
          disabled={isFetching}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: `${meta.color}12`, color: meta.color }}
        >
          <i className={`ri-refresh-line text-[10px] ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {latestReading.soc_percent !== null && (
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "#ffffff" }}>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Battery</span>
            <span className="text-lg font-black" style={{
              color: (latestReading.soc_percent ?? 0) >= 60 ? "var(--color-success)" : (latestReading.soc_percent ?? 0) >= 30 ? "var(--color-warning)" : "#f43f5e"
            }}>
              {latestReading.soc_percent}%
            </span>
            {latestReading.battery_voltage && (
              <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{latestReading.battery_voltage.toFixed(1)}V</span>
            )}
          </div>
        )}
        {latestReading.pv_power_w !== null && (
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "#ffffff" }}>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Solar now</span>
            <span className="text-lg font-black" style={{ color: "var(--color-warning)" }}>{Math.round(latestReading.pv_power_w)}W</span>
            {latestReading.daily_yield_wh && (
              <span className="text-[9px]" style={{ color: "#9a9a8a" }}>
                {latestReading.daily_yield_wh >= 1000
                  ? `${(latestReading.daily_yield_wh / 1000).toFixed(2)}kWh today`
                  : `${Math.round(latestReading.daily_yield_wh)}Wh today`}
              </span>
            )}
          </div>
        )}
        {latestReading.battery_current !== null && (
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "#ffffff" }}>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Current</span>
            <span className="text-lg font-black" style={{
              color: (latestReading.battery_current ?? 0) > 0 ? "var(--color-success)" : "#f43f5e"
            }}>
              {(latestReading.battery_current ?? 0) > 0 ? "+" : ""}
              {latestReading.battery_current?.toFixed(1)}A
            </span>
            <span className="text-[9px]" style={{ color: "#9a9a8a" }}>
              {(latestReading.battery_current ?? 0) > 0 ? "charging" : "discharging"}
            </span>
          </div>
        )}
        {latestReading.charge_state && (
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "#ffffff" }}>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Charge mode</span>
            <span className="text-sm font-bold leading-tight mt-0.5" style={{ color: "var(--color-ink)" }}>
              {chargeStateLabels[latestReading.charge_state] ?? latestReading.charge_state}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Connection Card ──────────────────────────────────────────────────────────

function ConnectionCard({
  connection,
  onEdit,
  onDelete,
  onRefresh,
  isFetching,
}: {
  connection: MonitoringConnection;
  onEdit: () => void;
  onDelete: () => void;
  onRefresh: () => void;
  isFetching: boolean;
}) {
  const meta = PROVIDER_META[connection.provider];
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lastSyncLabel = (() => {
    if (!connection.last_sync_at) return "Never synced";
    const mins = Math.floor((Date.now() - new Date(connection.last_sync_at).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  })();

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      <div className="flex items-center gap-3 p-4 border-b" style={{ borderColor: "#f0ece4", background: `${meta.color}04` }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-xl`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
            {connection.display_name ?? meta.label}
          </p>
          <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
            {meta.label}
            {connection.device_model ? ` · ${connection.device_model}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
            style={{
              background: connection.is_active ? "rgba(34,197,94,0.1)" : "rgba(156,163,175,0.1)",
              border: `1px solid ${connection.is_active ? "rgba(34,197,94,0.2)" : "rgba(156,163,175,0.2)"}`,
            }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ background: connection.is_active ? "var(--color-success)" : "#9ca3af" }}
            />
            <span className="text-[10px] font-bold" style={{ color: connection.is_active ? "var(--color-success)" : "#9ca3af" }}>
              {connection.is_active ? "Active" : "Paused"}
            </span>
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-4 text-[10px] mb-3" style={{ color: "var(--color-ink-faint)" }}>
          <span><i className="ri-time-line mr-1" />Syncs every {connection.sync_interval_minutes}min</span>
          <span><i className="ri-refresh-line mr-1" />{lastSyncLabel}</span>
          {connection.last_error && (
            <span className="flex items-center gap-1" style={{ color: "#f43f5e" }}>
              <i className="ri-error-warning-line" />Last sync failed
            </span>
          )}
        </div>

        {/* Live reading preview */}
        <LiveReadingPreview connection={connection} onRefresh={onRefresh} isFetching={isFetching} />

        {connection.last_error && (
          <div className="mt-3 flex items-start gap-2 p-3 rounded-xl" style={{ background: "rgba(244,63,94,0.05)", border: "1px solid rgba(244,63,94,0.15)" }}>
            <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold" style={{ color: "#f43f5e" }}>Last sync error</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{connection.last_error}</p>
            </div>
          </div>
        )}

        <div className="flex gap-2 mt-4">
          <button
            onClick={onEdit}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "#f5f2ec", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
          >
            <i className="ri-edit-line text-[11px]" />Edit
          </button>
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{ background: "rgba(244,63,94,0.06)", color: "#f43f5e", border: "1px solid rgba(244,63,94,0.15)" }}
            >
              <i className="ri-delete-bin-line text-[11px]" />Disconnect
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold" style={{ color: "#f43f5e" }}>Sure?</span>
              <button
                onClick={() => { onDelete(); setConfirmDelete(false); }}
                className="px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap text-white"
                style={{ background: "#f43f5e" }}
              >
                Yes, disconnect
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "#f5f2ec", color: "#6b7c6e" }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Provider Selection Card ──────────────────────────────────────────────────

function ProviderCard({
  provider,
  isConnected,
  onClick,
}: {
  provider: MonitoringProvider;
  isConnected: boolean;
  onClick: () => void;
}) {
  const meta = PROVIDER_META[provider];

  return (
    <button
      onClick={onClick}
      className="flex flex-col gap-3 p-5 rounded-2xl border text-left cursor-pointer transition-all w-full"
      style={isConnected
        ? { background: `${meta.color}06`, borderColor: `${meta.color}30` }
        : { background: "#faf8f4", borderColor: "#e8e3da" }
      }
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-xl`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{meta.label}</p>
          {isConnected && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold" style={{ color: "var(--color-success)" }}>
              <i className="ri-check-line text-[9px]" />Connected
            </span>
          )}
        </div>
        <i className="ri-add-circle-line text-lg flex-shrink-0" style={{ color: isConnected ? "var(--color-success)" : meta.color }} />
      </div>
      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{meta.description}</p>
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MonitoringConnectPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const access = useFeatureAccess();
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [activeSystemId, setActiveSystemIdState] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<{ provider: MonitoringProvider; existing: MonitoringConnection | null } | null>(null);
  const [loadingSystem, setLoadingSystem] = useState(true);

  const activeSystemIdResolved = activeSystemId ?? systems[0]?.id ?? "";
  const systemsLoaded = !loadingSystem && systems.length > 0;
  const {
    connections,
    isFetching,
    refresh,
    saveConnection,
    deleteConnection,
    testConnection,
    loadConnections,
  } = useLiveMonitoring(activeSystemIdResolved);

  const [searchParams] = useSearchParams();

  useEffect(() => {
    setLoadingSystem(true);
    loadAllSystemsAsync().then((s) => {
      setSystems(s);
      // If arriving from wizard with a rigId, pre-select that rig as default pairing target
      const wizardRigId = searchParams.get("rigId");
      const preferred = (wizardRigId && s.find((sys) => sys.id === wizardRigId))
        ? wizardRigId
        : getActiveSystemId() ?? s[0]?.id ?? null;
      setActiveSystemIdState(preferred);
      setLoadingSystem(false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (data: Parameters<typeof saveConnection>[0]) => {
    if (!activeSystemIdResolved) {
      showToast("No system selected — please create a system first", "error");
      return false;
    }
    if (!user) {
      showToast("Not logged in — please sign in and try again", "error");
      return false;
    }

    try {
      // Build provider-specific payload
      const provider = data.provider;
      const meta = PROVIDER_META[provider];
      const providerPayload: Record<string, unknown> = {};
      meta.fields.forEach((f) => {
        providerPayload[f.key] = ((data as Record<string, unknown>)[f.key] as string) ?? null;
      });

      const ok = await saveConnection({
        ...(data.id ? { id: data.id } : {}),
        provider: data.provider,
        display_name: data.display_name ?? null,
        system_id: activeSystemIdResolved,
        is_active: true,
        sync_interval_minutes: 5,
        ...providerPayload,
      });

      if (!ok) {
        console.error("[handleSave] saveConnection returned false — check console for Supabase error details");
        showToast("Save failed — check your connection and try again", "error");
        return false;
      }

      showToast("Connection saved!", "success");
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[handleSave] exception:", msg);
      showToast(`Error: ${msg}`, "error");
      return false;
    }
  };

  const handleDelete = async (connectionId: string) => {
    const ok = await deleteConnection(connectionId);
    if (ok) showToast("Connection removed", "success");
  };

  const activeSystem = systems.find((s) => s.id === activeSystemIdResolved);
  const activeMeta = activeSystem ? SYSTEM_TYPE_META[activeSystem.type] : null;

  const connectedProviders = new Set(connections.map((c) => c.provider));

  return (
    <PageShell
      seoTitle="Live Monitoring — Connect Victron VRM & Renogy | Off-Grid Advisor"
      seoDescription="Connect your Victron VRM or Renogy ONE Core to get live battery SOC, solar yield, and energy data in your dashboard."
      seoKeywords="Victron VRM, Renogy ONE, live solar monitoring, battery SOC, off-grid monitoring"
    >
      <div className="max-w-4xl mx-auto py-10">
        {/* Intent breadcrumb */}
        <IntentBreadcrumb sourceLabel="Connecting monitoring for your new rig" />

        {/* Watt intro */}
        <WattPageIntroBanner pagePath="/monitoring-connect" />

        {/* Traveller+ gate */}
        {user && !access.canUseMonitoring && (
          <div className="mb-8">
            <UpgradePrompt
              target="traveller"
              feature="Live Monitoring — Traveller feature"
              description="Connect Victron VRM, Renogy ONE, EcoFlow, or Bluetti to pull live battery SOC, solar yield, and charge state into your dashboard. Available on Traveller and Vanlifer plans."
              variant="inline"
              crossTierContext={access.role === "builder" ? "builder-on-traveller" : undefined}
            />
          </div>
        )}


        {/* Header */}
        <div className="mb-8">
          <Link to="/rigs" className="inline-flex items-center gap-1.5 text-sm font-semibold mb-4 cursor-pointer whitespace-nowrap" style={{ color: "#9a9a8a" }}>
            <i className="ri-arrow-left-line text-sm" />Back to dashboard
          </Link>
          <h1 className="text-2xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Live Monitoring</h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Connect your monitoring system to pull live battery SOC, solar yield, and energy data directly into your dashboard and morning check-in. No more manual entry.
          </p>
        </div>

        {/* No system warning */}
        {systemsLoaded && !activeSystemIdResolved && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-2xl" style={{ background: "rgba(244,63,94,0.05)", border: "1px solid rgba(244,63,94,0.2)" }}>
            <i className="ri-error-warning-line text-base flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
            <div>
              <p className="text-sm font-bold" style={{ color: "#f43f5e" }}>No system found</p>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                You need to create a system before connecting monitoring.{" "}
                <Link to="/rigs" className="font-bold underline cursor-pointer" style={{ color: "#f43f5e" }}>
                  Create a rig →
                </Link>
              </p>
            </div>
          </div>
        )}

        {/* System selector */}
        {systems.length > 1 && (
          <div className="mb-6 flex items-center gap-3 p-4 rounded-2xl border" style={{ background: "#fff", borderColor: "#e8e3da" }}>
            <i className="ri-settings-3-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>Connecting for:</span>
            <div className="flex gap-2 flex-wrap">
              {systems.map((s) => {
                const sm = SYSTEM_TYPE_META[s.type];
                return (
                  <button
                    key={s.id}
                    onClick={() => setActiveSystemIdState(s.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={s.id === activeSystemIdResolved
                      ? { background: sm.color, color: "#fff" }
                      : { background: "color-mix(in srgb, #0000.05)", color: "#6b7c6e" }
                    }
                  >
                    <i className={`${sm.icon} text-[10px]`} />
                    {getDisplayName(s)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active system indicator */}
        {activeSystem && activeMeta && (
          <div className="mb-6 flex items-center gap-3 p-4 rounded-2xl" style={{ background: `${activeMeta.color}08`, border: `1px solid ${activeMeta.color}25` }}>
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${activeMeta.color}15` }}>
              <i className={`${activeMeta.icon} text-lg`} style={{ color: activeMeta.color }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{getDisplayName(activeSystem)}</p>
              <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                {activeSystem.voltage}V · {activeMeta.label}
                {connections.length > 0 ? ` · ${connections.length} connection${connections.length > 1 ? "s" : ""}` : " · No connections yet"}
              </p>
            </div>
          </div>
        )}

        {/* Existing connections */}
        {connections.length > 0 && (
          <div className="mb-8">
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
              Active Connections
            </p>
            <div className="flex flex-col gap-4">
              {connections.map((conn) => (
                <ConnectionCard
                  key={conn.id}
                  connection={conn}
                  onEdit={() => setShowForm({ provider: conn.provider, existing: conn })}
                  onDelete={() => handleDelete(conn.id)}
                  onRefresh={refresh}
                  isFetching={isFetching}
                />
              ))}
            </div>
          </div>
        )}

        {/* Add new connection */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            {connections.length > 0 ? "Add Another Connection" : "Connect a Monitoring System"}
          </p>

          {/* What live monitoring unlocks */}
          {connections.length === 0 && (
            <div className="mb-5 p-5 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-sm font-black mb-3" style={{ color: "var(--color-ink)" }}>What you unlock with live monitoring</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { icon: "ri-battery-2-charge-line", color: "var(--color-success)", label: "Auto SOC in morning check-in", desc: "Battery level appears automatically — no tapping required" },
                  { icon: "ri-sun-line", color: "var(--color-warning)", label: "Real solar yield vs forecast", desc: "Actual kWh generated vs what we predicted — forecast gets smarter" },
                  { icon: "ri-sparkling-line", color: "#a78bfa", label: "Smarter AI briefings", desc: "Off-Grid Advisor sees real numbers, not estimates — recommendations are precise" },
                  { icon: "ri-lightbulb-line", color: "#eab308", label: "Upgrade nudges from real data", desc: "\"Your SOC never hits 100% — here\'s why\" backed by your actual readings" },
                ].map((item) => (
                  <div key={item.label} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "#faf8f4" }}>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${item.color}12` }}>
                      <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                      <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loadingSystem ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <i className="ri-loader-4-line animate-spin text-xl" style={{ color: "var(--color-ink-faint)" }} />
                <span className="text-sm" style={{ color: "var(--color-ink-faint)" }}>Loading your systems...</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["victron_vrm", "renogy_one", "ecoflow", "bluetti"] as MonitoringProvider[]).map((p) => (
                <ProviderCard
                  key={p}
                  provider={p}
                  isConnected={connectedProviders.has(p)}
                  onClick={() => {
                    if (!activeSystemIdResolved) {
                      showToast("Create a system first before connecting monitoring", "error");
                      return;
                    }
                    setShowForm({ provider: p, existing: connections.find((c) => c.provider === p) ?? null });
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Not authenticated */}
        {!user && (
          <div className="mt-8 p-6 rounded-2xl text-center" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
            <i className="ri-lock-line text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to connect monitoring</p>
            <p className="text-[11px] mb-4" style={{ color: "var(--color-ink-muted)" }}>Your API credentials are stored securely per-account</p>
            <button
              onClick={() => navigate("/auth")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              Sign in to connect
            </button>
          </div>
        )}
      </div>

      {/* Connection Form Modal */}
      {showForm && activeSystemIdResolved && (
        <ConnectionFormModal
          provider={showForm.provider}
          systemId={activeSystemIdResolved}
          existing={showForm.existing}
          onSave={handleSave}
          onClose={() => setShowForm(null)}
          onTest={testConnection}
        />
      )}
    </PageShell>
  );
}
