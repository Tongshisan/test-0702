import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface SecuritySettings {
  totp_enabled: boolean;
  totp_verified_at: string | null;
  passkey_enabled: boolean;
  login_alerts_enabled: boolean;
  anomaly_detection_enabled: boolean;
  require_email_confirm_for_sensitive: boolean;
  last_password_change: string | null;
}

export interface SecurityAuditEntry {
  id: string;
  event_type: string;
  event_description: string;
  ip_address: string | null;
  location_approx: string | null;
  severity: "info" | "warning" | "critical";
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface LoginAnomaly {
  id: string;
  anomaly_type: string;
  severity: "warning" | "critical";
  details: Record<string, unknown>;
  location_approx: string | null;
  created_at: string;
}

export interface LinkedIdentity {
  id: string;
  provider: string;
  identity_data?: {
    email?: string;
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
    sub?: string;
    [key: string]: unknown;
  };
  last_sign_in_at: string | null;
  created_at: string;
}

export function useSecuritySettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [auditLog, setAuditLog] = useState<SecurityAuditEntry[]>([]);
  const [anomalies, setAnomalies] = useState<LoginAnomaly[]>([]);
  const [identities, setIdentities] = useState<LinkedIdentity[]>([]);
  const [loading, setLoading] = useState(true);
  const [identityLoading, setIdentityLoading] = useState(false);

  const fetchSettings = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from("user_security_settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (data) {
      setSettings({
        totp_enabled: data.totp_enabled,
        totp_verified_at: data.totp_verified_at,
        passkey_enabled: data.passkey_enabled,
        login_alerts_enabled: data.login_alerts_enabled,
        anomaly_detection_enabled: data.anomaly_detection_enabled,
        require_email_confirm_for_sensitive: data.require_email_confirm_for_sensitive,
        last_password_change: data.last_password_change,
      });
    } else {
      setSettings({
        totp_enabled: false,
        totp_verified_at: null,
        passkey_enabled: false,
        login_alerts_enabled: true,
        anomaly_detection_enabled: true,
        require_email_confirm_for_sensitive: true,
        last_password_change: null,
      });
    }
  }, [user]);

  const fetchAuditLog = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from("security_audit_log")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    setAuditLog(data || []);
  }, [user]);

  const fetchAnomalies = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from("login_anomalies")
      .select("*")
      .eq("user_id", user.id)
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(20);

    setAnomalies(data || []);
  }, [user]);

  const fetchIdentities = useCallback(async () => {
    setIdentityLoading(true);
    try {
      if (!user || !user.identities) {
        setIdentities([]);
        return;
      }
      setIdentities(user.identities as LinkedIdentity[]);
    } catch {
      setIdentities([]);
    } finally {
      setIdentityLoading(false);
    }
  }, [user]);

  const linkGoogleIdentity = useCallback(async () => {
    try {
      // linkIdentity requires manual linking to be enabled in Supabase Auth settings
      // @ts-expect-error — available in supabase-js >= 2.39.0
      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/profile?tab=security`,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to link Google account" };
    }
  }, []);

  const unlinkIdentity = useCallback(async (identity: LinkedIdentity) => {
    try {
      // User must have >= 2 identities to unlink
      if (identities.length < 2) {
        return { error: "You must have at least two sign-in methods to remove one." };
      }
      // @ts-expect-error — available in supabase-js >= 2.39.0
      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) return { error: error.message };
      await fetchIdentities();
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to unlink identity" };
    }
  }, [identities, fetchIdentities]);

  const updateSettings = useCallback(async (updates: Partial<SecuritySettings>) => {
    if (!user) return false;

    const { error } = await supabase
      .from("user_security_settings")
      .upsert({
        user_id: user.id,
        ...updates,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

    if (error) return false;
    await fetchSettings();
    return true;
  }, [user, fetchSettings]);

  const setupTOTP = useCallback(async () => {
    if (!user) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const res = await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/setup-totp`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "generate" }),
      }
    );

    if (!res.ok) return null;
    return res.json();
  }, [user]);

  const verifyTOTP = useCallback(async (token: string) => {
    if (!user) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const res = await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/setup-totp`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "verify", token }),
      }
    );

    if (!res.ok) return null;
    const result = await res.json();
    if (result.success) await fetchSettings();
    return result;
  }, [user, fetchSettings]);

  const disableTOTP = useCallback(async (token: string) => {
    if (!user) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const res = await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/setup-totp`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "disable", token }),
      }
    );

    if (!res.ok) return null;
    const result = await res.json();
    if (result.success) await fetchSettings();
    return result;
  }, [user, fetchSettings]);

  const logSecurityEvent = useCallback(async (
    eventType: string,
    description: string,
    severity: "info" | "warning" | "critical" = "info",
    metadata?: Record<string, unknown>
  ) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/log-security-event`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          event_type: eventType,
          event_description: description,
          severity,
          metadata: metadata || {},
        }),
      }
    );
  }, []);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([fetchSettings(), fetchAuditLog(), fetchAnomalies(), fetchIdentities()]).finally(() =>
      setLoading(false)
    );
  }, [user, fetchSettings, fetchAuditLog, fetchAnomalies, fetchIdentities]);

  return {
    settings,
    auditLog,
    anomalies,
    identities,
    loading,
    identityLoading,
    updateSettings,
    setupTOTP,
    verifyTOTP,
    disableTOTP,
    logSecurityEvent,
    linkGoogleIdentity,
    unlinkIdentity,
    refresh: () => {
      fetchSettings();
      fetchAuditLog();
      fetchAnomalies();
      fetchIdentities();
    },
  };
}